#version 300 es
precision highp float;
in vec3 v_normal;
in vec3 v_fragPos;
uniform vec3 u_color;
uniform vec3 u_lightPos;
uniform vec3 u_viewPos;
out vec4 fragColor;
void main() {
  vec3 norm     = normalize(v_normal);
  vec3 lightDir = normalize(u_lightPos - v_fragPos);
  vec3 viewDir  = normalize(u_viewPos - v_fragPos);
  vec3 reflDir  = reflect(-lightDir, norm);

  float ambient  = 0.2;
  float diff     = max(dot(norm, lightDir), 0.0);
  float spec     = pow(max(dot(viewDir, reflDir), 0.0), 32.0) * 0.5;

  vec3 col = u_color * (ambient + diff) + vec3(spec);
  fragColor = vec4(col, 1.0);
}
