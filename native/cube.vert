#version 450
layout(push_constant) uniform Transform { mat4 mvp; } transform;
layout(location = 0) flat out vec3 tint;
const vec3 corners[8] = vec3[](
    vec3(-1,-1,-1), vec3(1,-1,-1), vec3(1,1,-1), vec3(-1,1,-1),
    vec3(-1,-1,1), vec3(1,-1,1), vec3(1,1,1), vec3(-1,1,1));
const int indices[36] = int[](
    0,1,2,0,2,3, 4,5,6,4,6,7, 0,4,7,0,7,3,
    1,5,6,1,6,2, 0,1,5,0,5,4, 3,2,6,3,6,7);
const vec3 colors[6] = vec3[](
    vec3(.7,.5,1), vec3(.25,.75,.95), vec3(.4,.85,.6),
    vec3(1,.55,.4), vec3(.9,.65,.95), vec3(.95,.8,.4));
void main() {
    gl_Position = transform.mvp * vec4(corners[indices[gl_VertexIndex]], 1);
    tint = colors[gl_VertexIndex / 6];
}
