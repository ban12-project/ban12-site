@group(0) @binding(0) var sheet: texture_2d<f32>;
@group(0) @binding(1) var filtering: sampler;
@group(0) @binding(2) var<uniform> viewSize: vec2f;

struct Vertex {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
  @location(1) opacity: f32,
}

@vertex fn vs_main(
  @builtin(vertex_index) index: u32,
  @location(0) bounds: vec4f,
  @location(1) tile: vec4f,
  @location(2) pose: vec2f,
) -> Vertex {
  // Expand each instance into a strip, rotating in board space before projection.
  let corner = vec2f(f32(index & 1u), f32(index >> 1u));
  let c = cos(pose.x);
  let s = sin(pose.x);
  let offset = mat2x2f(c, s, -s, c) * ((corner - 0.5) * bounds.zw);
  let position = (bounds.xy + offset) / viewSize;
  var out: Vertex;
  out.position = vec4f(position * vec2f(2, -2) + vec2f(-1, 1), 0, 1);
  out.uv = (tile.xy + corner * tile.zw) / vec2f(textureDimensions(sheet));
  out.opacity = clamp(pose.y, 0., 1.);
  return out;
}

@fragment fn fs_main(input: Vertex) -> @location(0) vec4f {
  // A half-level bias keeps the ink outlines crisp at small sizes.
  // Opacity scales both RGB and alpha because the sheet is premultiplied.
  return textureSampleBias(sheet, filtering, input.uv, -0.5) * input.opacity;
}
