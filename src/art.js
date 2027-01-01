export function describeArt(artwork) {
  if (artwork.share_license_status !== 'CC0') throw new Error(`Artwork ${artwork.id} is not CC0`);
  return {
    id: artwork.id,
    title: artwork.title.trim(),
    artist: artwork.creators?.[0]?.description?.split(' (')[0] ?? 'Unknown artist',
    year: artwork.creation_date,
    url: artwork.url,
    image: artwork.images.print.url,
  };
}
