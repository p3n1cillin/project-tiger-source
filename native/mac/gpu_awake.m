// SPDX-License-Identifier: GPL-2.0-or-later
// macOS picks the GPU's clock from how busy it looks. A frame here is a hundred short passes and dispatches that wait for each
// other, so the GPU looks half idle and stays at about half its clock (M5: 800 to 990 MHz of 1578) while the game waits for
// it. One thread of compute, back to back, keeps it from looking idle. It runs only while the game misses its frame rate:
// at the rate, the low clock is enough and cooler. Off by default: it raised the clock but no frame rate once the empty
// jobs were gone (rect_vertex.cpp). D1_GPU_AWAKE=1 turns it on.
#import <Metal/Metal.h>
#include <pthread.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

void d1_log(const char* fmt, ...);
unsigned long d1_flip_count(void);
int d1_rate_current(void);     // frames a second the player asked for; 0: no limit
int d1m_awake_off;             // D1_OFF_FILE
int d1m_awake_all;             // the word steady there: kept awake at the full rate too, against single late frames

static double now_s(void) { return (double)clock_gettime_nsec_np(CLOCK_UPTIME_RAW) / 1e9; }

// The same moment on the CPU's clock (CLOCK_UPTIME_RAW) and on the GPU's, in ns, for the late-frame recorder (hitch.c)
int d1m_gpu_clock(uint64_t* cpu, uint64_t* gpu) {
    static id<MTLDevice> dev;
    if (!dev && !(dev = MTLCreateSystemDefaultDevice())) return 0;
    MTLTimestamp c, g;
    uint64_t a = clock_gettime_nsec_np(CLOCK_UPTIME_RAW);
    [dev sampleTimestamps:&c gpuTimestamp:&g];
    *cpu = a + (clock_gettime_nsec_np(CLOCK_UPTIME_RAW) - a) / 2;
    *gpu = g;
    return 1;
}

static void* awake_thread(void* a) {
    (void)a;
    pthread_setname_np("d1 GPU awake");
    pthread_set_qos_class_self_np(QOS_CLASS_UTILITY, 0);
    @autoreleasepool {
        id<MTLDevice> dev = MTLCreateSystemDefaultDevice();
        NSError* err = nil;
        id<MTLLibrary> lib = [dev newLibraryWithSource:@"kernel void spin(device uint* o [[buffer(0)]], constant uint& n [[buffer(1)]]) {"
                                                        "uint x = o[0] | 1; for (uint i = 0; i < n; i++) x = x * 1664525u + 1013904223u + (x >> 7); o[0] = x; }"
                                               options:nil error:&err];
        id<MTLFunction> fn = [lib newFunctionWithName:@"spin"];
        id<MTLComputePipelineState> pipe = fn ? [dev newComputePipelineStateWithFunction:fn error:&err] : nil;
        id<MTLCommandQueue> queue = [dev newCommandQueue];
        id<MTLBuffer> buf = [dev newBufferWithLength:16 options:MTLResourceStorageModePrivate];
        if (!pipe || !queue || !buf) {
            d1_log("[awake] not available: %s", err ? err.localizedDescription.UTF8String : "no Metal device");
            return NULL;
        }
        dispatch_semaphore_t room = dispatch_semaphore_create(0);
        for (int i = 0; i < 2; i++) dispatch_semaphore_signal(room);
        uint32_t loops = 1000000;
        int on = 0;
        double t0 = now_s(), missed = 0, ended = 0, hold = 20;
        unsigned long f0 = d1_flip_count();
        for (;;) {
            double t = now_s();
            if (t - t0 >= 1) {
                unsigned long f = d1_flip_count();
                double fps = (f - f0) / (t - t0), want = d1_rate_current();
                t0 = t; f0 = f;
                int late = fps > 5 && (want <= 0 || fps < want * 0.93);
                if (late) missed = t;
                int next = !d1m_awake_off && (d1m_awake_all ? fps > 5 : on ? t - missed < hold : late);
                if (next != on) {
                    // back on right after going off: the rate needs it, so hold on longer each time
                    if (next) { hold = ended && t - ended < 10 ? (hold < 300 ? hold * 2 : hold) : 20; }
                    else ended = t;
                    on = next;
                    d1_log("[awake] GPU kept awake: %s (%.0f of %.0f fps)%s", on ? "on" : "off", fps, want, d1m_awake_off ? ", by the switch" : "");
                }
            }
            if (!on) { usleep(250000); continue; }
            if (dispatch_semaphore_wait(room, dispatch_time(DISPATCH_TIME_NOW, 500 * NSEC_PER_MSEC))) continue;
            @autoreleasepool {
                id<MTLCommandBuffer> cb = [queue commandBuffer];
                id<MTLComputeCommandEncoder> enc = [cb computeCommandEncoder];
                [enc setComputePipelineState:pipe];
                [enc setBuffer:buf offset:0 atIndex:0];
                [enc setBytes:&loops length:4 atIndex:1];
                [enc dispatchThreads:MTLSizeMake(1, 1, 1) threadsPerThreadgroup:MTLSizeMake(1, 1, 1)];
                [enc endEncoding];
                [cb addCompletedHandler:^(id<MTLCommandBuffer> c) { (void)c; dispatch_semaphore_signal(room); }];
                [cb commit];
            }
        }
    }
}

void d1m_gpu_awake_start(void) {
    const char* e = getenv("D1_GPU_AWAKE");
    if (!e || strcmp(e, "1")) return;
    pthread_t t;
    if (!pthread_create(&t, NULL, awake_thread, NULL)) pthread_detach(t);
}
