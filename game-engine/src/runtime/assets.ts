import type { ImageAsset } from "../content/types.js";

export function imageAssetSource(asset: ImageAsset): string {
    return typeof asset === "string" ? asset : asset.src;
}
