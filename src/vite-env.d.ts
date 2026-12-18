/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_MECHANICS_LAB?: string;
  readonly VITE_ENABLE_DESIGN_LAB?: string;
  readonly VITE_ENABLE_CONSTRUCTION_LAB?: string;
  readonly VITE_QA_MODE?: string;
  readonly VITE_CANDIDATE_SHA?: string;
  readonly VITE_ENABLE_PRELAUNCH_LEVEL_SELECT?: string;
}
