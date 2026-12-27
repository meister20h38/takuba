import { useTexture } from "@react-three/drei";
import type { GamePackage } from "@takuba/shared";
import { assetUrl } from "./assetUrl";

export function collectPackageTextureUrls(pkg: GamePackage): string[] {
  const urls = new Set<string>();
  if (pkg.boardTexture) {
    urls.add(assetUrl(pkg.boardTexture));
  }
  for (const template of Object.values(pkg.templates)) {
    if (template.frontTexture) {
      urls.add(assetUrl(template.frontTexture));
    }
    if (template.backTexture) {
      urls.add(assetUrl(template.backTexture));
    }
  }
  for (const deck of pkg.decks) {
    if (deck.backTexture) {
      urls.add(assetUrl(deck.backTexture));
    }
  }
  return Array.from(urls);
}

export function preloadPackageTextures(pkg: GamePackage): void {
  for (const url of collectPackageTextureUrls(pkg)) {
    useTexture.preload(url);
  }
}
