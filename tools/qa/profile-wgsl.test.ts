import { expect, test } from 'vitest';
// @ts-expect-error a plain script without types
import { wgslCounter } from './profile-wgsl.mjs';

const count = (body: string): string[] => [...wgslCounter()(`fn half( x : f32 ) -> f32 { return x * 0.5; }\n@fragment fn main( @location( 0 ) v : vec3<f32> ) -> @location( 0 ) vec4<f32> { ${body} }`).code.matchAll(/owi_n \+= vec2<f32>\( (\d+)\.0, (\d+)/g)].map((m) => `${m[1]}/${m[2]}`);

test('operations of a line follow from its types', () => {
  expect(count('let a = v * vec3<f32>( 2.0 ); let b = dot( a, v ); return vec4<f32>( mix( a, v, b ), 1.0 );')).toEqual(['1/0', `${3 + 5 + 9}/0`]);
});

test('a branch counts apart from what runs before it', () => {
  expect(count('var x : f32; if ( ( v.x > 0.5 ) ) { x = sin( v.x ); } else { x = half( v.y ); } return vec4<f32>( x + 1.0 );')).toEqual(['1/0', '1/0', '4/0', '1/0']);
});

test('a loop pays for its condition every time', () => {
  const { code } = wgslCounter()('@fragment fn main() -> @location( 0 ) vec4<f32> { var x : f32 = 0.0; for ( var i : i32 = 0; i < 4; i ++ ) { x += 1.0; } return vec4<f32>( x ); }');
  expect(code).toMatch(/for \( var i : i32 = 0 ; i < 4 ; i \+\+ \) \{\s*owi_n \+= vec2<f32>\( 2\.0, 0\.0 \);/);
});
