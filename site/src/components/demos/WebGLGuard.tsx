import React, {Component, useEffect, useState, type ReactNode} from 'react';

/**
 * Wraps a 3D demo so a browser without WebGL (or one whose context fails) shows a short message instead
 * of a blank box. The game does the same with CanvasErrorBoundary in Game.tsx.
 *
 * The check runs after mount, not during render: the page is pre-rendered on the server, where there is
 * no WebGL, and the first render in the browser has to match that HTML or React reports a hydration error.
 */
export function hasWebGL(version: 1 | 2 = 1) {
  try {
    const c = document.createElement('canvas');
    const gl = (version === 2 ? c.getContext('webgl2') : c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    // Hand the test context back straight away: browsers only allow a handful at once.
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

class Boundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() {
    return {failed: true};
  }
  render() {
    return this.state.failed ? <Message text="This demo couldn't start its 3D view in this browser. The code listings still apply." /> : this.props.children;
  }
}

function Message({text}: {text: string}) {
  return <div style={{display: 'grid', placeItems: 'center', height: '100%', padding: '1rem', color: '#fde68a', textAlign: 'center'}}>{text}</div>;
}

export default function WebGLGuard({children, version = 1}: {children: ReactNode; version?: 1 | 2}) {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => setOk(hasWebGL(version)), [version]);
  if (ok === null) return null;
  if (!ok) return <Message text={`This demo needs WebGL${version === 2 ? ' 2' : ''}, which isn't available in this browser right now. The code listings still apply.`} />;
  return <Boundary>{children}</Boundary>;
}
