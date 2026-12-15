// Still frames for legacy uploads that predate automatic video covers.
// Match the exact public bucket and object. Cache parameters don't change the clip.
const mediaRoot = 'https://ohytlrgfpcpvnqgdpqap.supabase.co/storage/v1/object/public/media/';
const coveredClips = new Set([
  'migrated/72a1ceda0_1000117946.mp4',
  'uploads/1783057058783-cpcoia-1000104675.mp4',
  'uploads/1783058242942-tw7olj-1000104060.mp4',
  'uploads/1783057937205-q451g3-1000103999.mp4',
  'uploads/1783057182660-aoq62y-1000105581.mp4',
  'uploads/1783054672649-k4b5gl-1000118600.mp4',
]);

export function localGalleryPoster(videoUrl) {
  if (typeof videoUrl !== 'string' || !videoUrl.startsWith(mediaRoot)) return '';
  const clip = videoUrl.slice(mediaRoot.length).split(/[?#]/, 1)[0];
  if (!coveredClips.has(clip)) return '';
  return '/gallery-posters/' + clip.slice(clip.lastIndexOf('/') + 1, -4) + '.webp';
}
