# Geometry Slicer

A 3D geometry slicing application built using raw WebGL2.

## Framework / Approach Used

- **Framework**: Custom engine built with **raw WebGL2**. The project does not use higher-level libraries like Three.js or Babylon.js, allowing for low-level control over vertex buffers, shader execution, and the rendering pipeline.
- **Language**: TypeScript + Vite for bundling and dev server.

## Shading Model Used

- **Phong Shading Model**: The rendering utilizes a custom implementation of the Phong reflection model. The scene uses vertex (`phong.vs`) and fragment (`phong.fs`) shaders to calculate ambient, diffuse, and specular lighting per-pixel based on a single point light source.

## Third-Party Libraries Used

- **`gl-matrix`**: Used for all high-performance vector and matrix math operations (e.g., `vec3`, `vec4`, `mat4`). Building a WebGL engine from scratch requires handling perspective projection, view matrices, model transformations, and ray-plane intersections; `gl-matrix` provides highly optimized implementations of these linear algebra fundamentals without the overhead of a full 3D engine.

## Geometry Slicing Approach Explained

- **Cutting Plane Derivation**: When the user draws a cut line on the screen, the start and end NDC (Normalized Device Coordinates) coordinates are unprojected into 3D world space using an inverted view-projection matrix. A drag direction vector is calculated between these two points. The cutting plane's normal is derived by taking the cross product of this drag direction vector and the world Up vector (`[0, 1, 0]`), creating a plane that is perpendicular to the screen and extends vertically.
- **Vertex Classification**: Every vertex in the mesh is tested against the cutting plane. The algorithm calculates the distance from the plane to each vertex using the dot product between the plane's normal and the vector from the plane's point to the vertex. Vertices with a distance >= 0 are classified as "above" the plane, and those with a distance < 0 are classified as "below".
- **Slicing and Cap Generation**: 
  - Triangles fully above or fully below the plane are kept in their respective meshes.
  - Triangles intersecting the plane are clipped into smaller triangles (one triangle and one quad, the latter split into two triangles), generating new intersection vertices on the plane's edge.
  - **Caps**: To seal the open holes created by the slice, the newly generated intersection points are collected. A centroid is calculated by averaging these intersection points. A triangle fan is then constructed connecting the centroid to pairs of intersection points along the edge, effectively capping the hole.

## Known Issues / Incomplete Areas

- **Concave Mesh Capping**: The cap generation algorithm utilizes a simple centroid-based triangle fan approach. While this works flawlessly for convex geometries (like simple cubes or spheres), it can result in self-intersecting or incorrect cap geometry if the cross-section of the cut is highly concave or contains multiple disconnected boundaries (e.g., a torus).
- **Hardcoded Lighting**: The light position and properties are currently hardcoded in the `Renderer` and shaders.
- **Basic Raycasting**: The object selection uses a simplified proximity-based distance check to the object's origin rather than a mathematically precise ray-to-mesh intersection algorithm (like bounding box or triangle-level picking).
