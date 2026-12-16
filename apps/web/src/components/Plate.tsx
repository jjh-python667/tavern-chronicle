import { lazy, Suspense, type ComponentProps } from 'react';

const Contents = lazy(() => import('../art/Plate'));
export function Plate(props: ComponentProps<typeof Contents>) {
  return <Suspense fallback={props.fallback ?? null}><Contents {...props}/></Suspense>;
}
