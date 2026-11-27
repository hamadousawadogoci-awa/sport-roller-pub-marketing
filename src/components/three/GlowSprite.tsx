"use client";

// Faux bloom : un plan additif qui porte un dégradé radial (pas de post-traitement).
// La texture est générée une fois (CanvasTexture) et libérée au démontage.
import { useEffect, useMemo } from "react";
import { AdditiveBlending, CanvasTexture, Color, SRGBColorSpace } from "three";
import { readCharteColors } from "./charte-colors";

const TEXTURE_SIZE = 128;

function createGlowTexture(color: Color): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const half = TEXTURE_SIZE / 2;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
    const css = `#${color.getHexString()}`;
    gradient.addColorStop(0, css);
    gradient.addColorStop(0.35, `${css}55`);
    gradient.addColorStop(1, `${css}00`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

type GlowSpriteProps = {
  /** Côté du plan, en unités de la scène. */
  size?: number;
  opacity?: number;
  position?: [number, number, number];
};

export default function GlowSprite({ size = 2.6, opacity = 0.45, position = [0, 0, -0.7] }: GlowSpriteProps) {
  const texture = useMemo(() => createGlowTexture(readCharteColors().neon), []);
  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh position={position} renderOrder={-1}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial
        map={texture}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  );
}
