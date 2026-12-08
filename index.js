/**
 * Host half of the 3D thinking plugin.
 *
 * This plugin is purely decorative/visual: the 3D "thinking" canvas and the
 * sidebar entry live in the Client module (client.js). The Host half registers
 * nothing because no business Service/Tool is needed — the streaming output
 * and chat flow are intentionally left untouched. The only Host-side concern
 * would persisting the user's chosen style/palette, which the browser stores
 * under a namespaced localStorage key, so there is nothing to wire here.
 */
export function apply() {}
