import { Fragment, type ReactNode } from 'react';
import { t } from '../i18n';

/** Like t(), for a sentence with markup inside: {0}, {1}… are replaced by the given elements. */
export function tj(he: string, ...parts: ReactNode[]): ReactNode {
  const s = t(he);
  const out: ReactNode[] = [];
  let last = 0;
  s.replace(/\{(\d+)\}/g, (m, i, at: number) => {
    out.push(s.slice(last, at), <Fragment key={at}>{parts[+i]}</Fragment>);
    last = at + m.length;
    return m;
  });
  out.push(s.slice(last));
  return <>{out}</>;
}
