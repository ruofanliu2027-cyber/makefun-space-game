// Keyboard and mouse input: thrust keys, scan, brake, pause, and clicking a site to set it as
// the navigation target. The mouse position is kept in canvas pixels for the renderer.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    clickX: 0,
    clickY: 0,
    scanPressed: false,
    clearNavPressed: false,
    brake: false,
    /** True while any thrust key is held. */
    thrusting: false,
    thrustX: 0,
    thrustY: 0,
  };

  const down = (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'KeyE') input.scanPressed = true;
    if (event.code === 'Escape') input.clearNavPressed = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  };
  const up = (event) => keys.delete(event.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = event.clientX - rect.left;
    input.clickY = event.clientY - rect.top;
    input.clicked = true;
  });

  /** Read the held keys into a thrust vector for this frame. */
  input.poll = () => {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    input.thrustX = len > 0 ? x / len : 0;
    input.thrustY = len > 0 ? y / len : 0;
    input.thrusting = len > 0;
    input.brake = keys.has('Space');
  };

  input.consumeScan = () => {
    const pressed = input.scanPressed;
    input.scanPressed = false;
    return pressed;
  };
  input.consumeClearNav = () => {
    const pressed = input.clearNavPressed;
    input.clearNavPressed = false;
    return pressed;
  };
  input.consumeClick = () => {
    const was = input.clicked;
    input.clicked = false;
    return was ? { x: input.clickX, y: input.clickY } : null;
  };
  return input;
}
