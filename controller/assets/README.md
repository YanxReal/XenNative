# Xbox 360 controller HD

`xbox360-controller-hd.glb` is the high-detail Xbox 360 gamepad rendered by
the Controller Lab. It was supplied to the project in the project-owned
`XBox360_Controller_HD.zip` archive on 2026-12-12.

| Property | Details |
|---|---|
| Source | Project-owner-provided archive; documented there as a procedural model |
| Original file | `XBox_360_controller_Realistic_HD.glb` |
| Size and geometry | 22.8 MB, about 32k triangles |
| Textures | 4K BaseColor/Normal/ORM PBR, AO bake and 3D button lettering |
| SHA-256 | `b04c02078012fa7206f9a328e68856ea6a1af9ec3ffb1a29ddf21ee5713c8339` |
| Licence | Created by the project owner; owned outright, with no third-party restrictions |

The consuming screen is `controller/controller-3d.tsx`. The model is a single
mesh, so the clickable button targets are projected 3D anchors in that file
rather than separate meshes.
