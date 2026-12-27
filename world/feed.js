// What a plugin says, for a world's page: listen("sine-of-our-times", { told, moved }).
//   told(readings, controls)   30 times a second: the capsule's feed(), as { name: [numbers] }, and every control, 0 to 1
//   moved(id, value)   a control was moved, 0 to 1. Not called for how they stood when the page was opened
export function listen(plugin, { told = () => {}, moved = () => {} }) {
  const controls = {};
  const source = new EventSource("/feed");   // comes back by itself if world.py is started again
  source.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.plugin !== plugin) return;
    for (const [id, value] of Object.entries(m.controls ?? {})) {
      if (id in controls && Math.abs(controls[id] - value) > 1e-5) moved(id, value);
      controls[id] = value;
    }
    if (m.readings) told(m.readings, controls);
  };
}
