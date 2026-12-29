import rajDarbarThumb from '../assets/images/projects/raj-darbar.jpg';
import hotelAryavartThumb from '../assets/images/projects/hotel-aryavart.jpg';
import hotelKdissonThumb from '../assets/images/projects/hotel-kdisson.jpg';
import hotelKuberKaimurThumb from '../assets/images/projects/hotel-kuber-kaimur-lazeez.jpg';
import shardaPalaceThumb from '../assets/images/projects/sharda-palace.jpg';
import mauryaRestaurantThumb from '../assets/images/maurya_family_restaurant_preview_1792855393605.jpg';
import aurevianAcademyThumb from '../assets/images/aurevian_crestwood_academy_preview_1798531571625.jpg';

export interface ThumbnailPreset {
  key: string;
  label: string;
  src: string;
}

export const THUMBNAIL_PRESETS: ThumbnailPreset[] = [
  { key: 'preset:raj-darbar', label: 'Raj Darbar Screenshot', src: rajDarbarThumb },
  { key: 'preset:hotel-aryavart', label: 'Hotel Aryavart Screenshot', src: hotelAryavartThumb },
  { key: 'preset:hotel-kdisson', label: 'Hotel Kdisson Screenshot', src: hotelKdissonThumb },
  { key: 'preset:hotel-kuber-kaimur-lazeez', label: 'Hotel Kuber & Kaimur Lazeez', src: hotelKuberKaimurThumb },
  { key: 'preset:sharda-palace', label: 'Sharda Palace Screenshot', src: shardaPalaceThumb },
  { key: 'preset:maurya-family-restaurant', label: 'Maurya Family Restaurant', src: mauryaRestaurantThumb },
  { key: 'preset:aurevian-crestwood-academy', label: 'Aurevian Crestwood Academy', src: aurevianAcademyThumb },
];

const PRESET_MAP: Record<string, string> = Object.fromEntries(
  THUMBNAIL_PRESETS.map((preset) => [preset.key, preset.src])
);

export function resolveProjectThumbnail(thumbnail: string): string {
  if (!thumbnail) return '';
  if (thumbnail.startsWith('preset:')) {
    return PRESET_MAP[thumbnail] || '';
  }
  return thumbnail;
}

export function getPresetKeyForProjectId(projectId: string): string {
  const key = `preset:${projectId}`;
  return key in PRESET_MAP ? key : '';
}
