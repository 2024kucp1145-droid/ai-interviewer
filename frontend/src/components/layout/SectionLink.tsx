import { Link, useLocation, type LinkProps } from 'react-router-dom';

type Props = Omit<LinkProps, 'to'> & { section?: string; to?: string };

// Keep the destination in router state so changing chapters doesn't pollute history.
export function SectionLink({ section, to = '/', ...props }: Props) {
  const location = useLocation();
  if (!section) return <Link to={to} {...props} />;
  const home = location.pathname === '/';
  return (
    <Link
      {...props}
      to={{ pathname: '/', search: home ? location.search : '' }}
      replace={home}
      state={{ ...(home ? location.state : null), homeSection: section }}
    />
  );
}
