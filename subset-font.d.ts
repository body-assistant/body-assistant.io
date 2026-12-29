declare module "subset-font" {
  /** The font with only the characters of the text, and with fixed values for variable axes such as wght. */
  export default function subsetFont(
    font: Buffer,
    text: string,
    options: { targetFormat: "woff2"; notdefOutline?: boolean; variationAxes?: Record<string, number> },
  ): Promise<Buffer>;
}
