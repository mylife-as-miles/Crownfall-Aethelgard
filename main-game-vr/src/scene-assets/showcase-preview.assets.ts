// Tooling-only entry. Do not import this manifest from production assets or main.
import { defineAssets } from '@iwsdk/core';
import productionAssets from '../assets.js';
import { createShowcasePreview } from './showcase.scene-asset.js';
export default defineAssets({ ...productionAssets, 'crownfall-showcase-preview': createShowcasePreview() });
