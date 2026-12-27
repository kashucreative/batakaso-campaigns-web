import { Hero } from '../../sections/Hero';
import { UseCases } from '../../sections/UseCases';

/**
 * One-pager: composes the home page sections in order (more sections follow).
 * The partner banner is part of the hero.
 */
export function HomePage() {
  return (
    <>
      <Hero />
      <UseCases />
    </>
  );
}
