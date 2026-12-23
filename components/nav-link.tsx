'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function NavLink({ href, children }: { href: string; children: string }) {
  return <Link href={href} aria-current={usePathname() === href ? 'page' : undefined}>{children}</Link>;
}
