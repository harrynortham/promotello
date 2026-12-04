// Loaded with `node --import` before a script that imports "@/..." modules.
import { register } from "node:module";

register("./alias-hook.mjs", import.meta.url);
