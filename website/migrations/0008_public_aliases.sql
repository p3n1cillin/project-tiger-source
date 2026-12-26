CREATE UNIQUE INDEX IF NOT EXISTS public_blog_alias
ON records(json_extract(payload,'$.public_slug'))
WHERE kind='devblogs' AND json_extract(payload,'$.public_slug') IS NOT NULL
AND json_extract(payload,'$.public_slug')<>'';
