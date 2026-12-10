-- Encrypted photos are application/octet-stream, not JPEG ciphertext in disguise.
-- Keep the private bucket, owner upload policy, size cap and one-time RPC intact.
begin;
update storage.buckets
set allowed_mime_types=array_append(allowed_mime_types,'application/octet-stream')
where id='orbit-view-once' and public=false and allowed_mime_types is not null
  and not ('application/octet-stream'=any(allowed_mime_types));
commit;
