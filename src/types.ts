export interface EngineInfo {
  id: string;
  name: string;
  badge: string;
  license: string;
  description: string;
  supportsMultiView: boolean;
  estimatedSeconds: number;
}

export interface StudioAsset {
  id: string;
  workspaceId?: string;
  createdBy?: string;
  name: string;
  prompt?: string;
  artStyle?: string;
  pose?: string;
  seed?: number;
  textureRes?: string;
  engine: string;
  quality: string;
  polycount: number;
  topology?: string;
  viewCount?: number;
  filename: string;
  modelUrl: string;
  previewImageUrl: string | null;
  byteSize: number;
  createdAt: string;
}

export interface GenerationJob {
  id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  stage: string;
  engine: string;
  asset: StudioAsset | null;
  error: string | null;
}

export interface StudioConfig {
  workerMode: 'demo' | 'custom_url' | 'modal';
  workerUrl: string;
  workerApiKey: string;
  colabNotebookUrl?: string;
  blenderHost: string;
  blenderPort: number;
}

export interface TeamUser {
  id: string;
  username: string;
  email: string;
  avatarUrl?: string | null;
  emailVerified?: boolean;
  provider?: 'google' | 'otp' | 'password';
}

export interface WorkspaceInfo {
  id: string;
  name: string;
  inviteCode: string;
  ownerId: string;
  memberIds: string[];
  createdAt: string;
}

export type ShadingMode = 'pbr' | 'clay' | 'wireframe' | 'normals' | 'particles';
export type BackdropTheme = 'dark' | 'light_gray' | 'blueprint';
export type LightingPreset = 'acid_cyber' | 'studio_softbox' | 'sunset_gold' | 'neon_tokyo' | 'daylight';
export type CameraPreset = 'front' | 'side' | 'back' | 'three_quarter' | 'reset';
export type MotionMode = 'off' | 'idle_breath' | 'holo_float' | 'clip';

export interface PbrTweaks {
  roughnessOffset: number;
  metallicOffset: number;
  emissiveBoost: number;
  exposure: number;
}

export interface MeshStats {
  vertices: number;
  triangles: number;
  materials: number;
  sizeText: string;
}
