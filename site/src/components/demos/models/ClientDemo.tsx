import React, {Component, useEffect, useState, type ComponentType, type ReactNode} from 'react';

/**
 * Loads a demo that imports the game's own modules only in the browser, after the page has hydrated.
 * Those modules touch WebGL, localStorage and the Playground config when they load, so keeping them out of
 * the server render (and out of the page's first bundle) is safer and lighter. While the module loads the
 * frame shows a placeholder of the same height; without WebGL, or if the demo throws, it shows a short
 * message instead of a blank box. Used by the models and lighting demos.
 */
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    // Hand the test context back straight away: browsers only allow a handful at once.
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

function Shell({title, height, children}: {title: string; height: number; children: ReactNode}) {
  return (
    <figure className="ew-demo not-content" aria-label={`Interactive demo: ${title}`}>
      <div className="ew-demo-bar">
        <strong>{title}</strong>
      </div>
      <div className="ew-demo-stage" style={{height, display: 'grid', placeItems: 'center', padding: '1rem', color: '#fde68a', textAlign: 'center'}}>
        {children}
      </div>
    </figure>
  );
}

class Boundary extends Component<{title: string; height: number; children: ReactNode}, {error: string | null}> {
  state = {error: null as string | null};
  static getDerivedStateFromError(e: unknown) {
    return {error: e instanceof Error ? e.message : String(e)};
  }
  render() {
    if (this.state.error)
      return (
        <Shell title={this.props.title} height={this.props.height}>
          This demo couldn't start in this browser ({this.state.error}). The code listings below still apply.
        </Shell>
      );
    return this.props.children;
  }
}

export default function ClientDemo({
  title,
  height,
  load,
  needsWebGL = true,
  props,
}: {
  title: string;
  height: number;
  load: () => Promise<{default: ComponentType<any>}>;
  needsWebGL?: boolean;
  props?: Record<string, unknown>;
}) {
  const [Demo, setDemo] = useState<ComponentType<any> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (needsWebGL && !hasWebGL()) {
      setError("This demo needs WebGL, which isn't available in this browser right now. The code listings below still apply.");
      return;
    }
    load()
      .then((m) => !cancelled && setDemo(() => m.default))
      .catch((e: Error) => !cancelled && setError(`The demo failed to load (${e.message}).`));
    return () => {
      cancelled = true;
    };
  }, [load, needsWebGL]);
  if (error) return <Shell title={title} height={height}>{error}</Shell>;
  if (!Demo) return <Shell title={title} height={height}>Loading the demo…</Shell>;
  return (
    <Boundary title={title} height={height}>
      <Demo {...props} />
    </Boundary>
  );
}
