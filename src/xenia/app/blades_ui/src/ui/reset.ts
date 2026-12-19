import type { Cvar } from "@bridge/native";

/**
 * Settings kept by "Reset to defaults", matching
 * `KeptByResetAll` in blades_model.cc: who signs in at boot, where saves and
 * caches live, and the config file's version. The dashboard's Advanced reset
 * and the development mock both use this list.
 */
export function keptByResetAll(cvar: Cvar) {
  return (
    cvar.category === "Profiles" ||
    cvar.category === "Config" ||
    cvar.name === "storage_root" ||
    cvar.name === "content_root" ||
    cvar.name === "cache_root" ||
    cvar.name === "install_root" ||
    cvar.name === "save_root" ||
    cvar.name === "local_network_permission_asked"
  );
}
