// Official brand marks from Simple Icons (CC0). Bundled locally so the logos always show.
import {
  siNetflix, siSpotify, siYoutube, siYoutubemusic, siApplemusic, siIcloud, siPrimevideo,
  siOpenai, siCanva, siGoogle, siCrunchyroll, siAmazonprime,
} from 'simple-icons';

const BY_DOMAIN = {
  'netflix.com': siNetflix,
  'spotify.com': siSpotify,
  'youtube.com': siYoutube,
  'music.youtube.com': siYoutubemusic,
  'music.apple.com': siApplemusic,
  'icloud.com': siIcloud,
  'primevideo.com': siPrimevideo,
  'openai.com': siOpenai,
  'chatgpt.com': siOpenai,
  'canva.com': siCanva,
  'one.google.com': siGoogle,
  'crunchyroll.com': siCrunchyroll,
  'amazon.com': siAmazonprime,
};

const BY_NAME = [
  ['netflix', siNetflix], ['spotify', siSpotify], ['youtube music', siYoutubemusic], ['youtube', siYoutube],
  ['apple music', siApplemusic], ['icloud', siIcloud], ['prime video', siPrimevideo], ['chatgpt', siOpenai],
  ['canva', siCanva], ['google one', siGoogle], ['crunchyroll', siCrunchyroll],
];

export function brandIcon(domain, name) {
  const d = (domain || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  if (BY_DOMAIN[d]) return BY_DOMAIN[d];
  const n = (name || '').toLowerCase();
  const hit = BY_NAME.find(([k]) => n.includes(k));
  return hit ? hit[1] : null;
}
