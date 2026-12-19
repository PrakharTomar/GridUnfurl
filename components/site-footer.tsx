import Link from "next/link";
import { Mail, ShieldCheck } from "lucide-react";
import { VisitCounter } from "@/components/visit-counter";
import { populatedCategories } from "@/tools/registry";

const groups: { title: string; links: { label: string; href: string; external?: boolean }[] }[] = [
  {
    title: "Tools",
    links: [{ label: "All tools", href: "/" }, ...populatedCategories.map((category) => ({ label: category.label, href: `/category/${category.slug}` }))],
  },
  {
    title: "Learn",
    links: [
      { label: "Guides", href: "/guides" },
      { label: "Request an automation", href: "/request" },
      { label: "About", href: "/about" },
    ],
  },
  {
    title: "Follow",
    links: [
      { label: "YouTube", href: "https://www.youtube.com/@GridUnfurl", external: true },
      { label: "Instagram", href: "https://www.instagram.com/gridunfurl", external: true },
      { label: "GitHub", href: "https://github.com/PrakharTomar/GridUnfurl", external: true },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-10 border-t border-slate-200 bg-white/60">
      <div className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 lg:px-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div className="col-span-2 md:col-span-1">
            <Link className="focus-ring inline-flex items-center gap-2 rounded-lg" href="/">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="" className="h-8 w-8" height={32} src="/favicon.svg" width={32} />
              <span className="text-base font-bold tracking-tight text-slate-900">Grid<span className="text-blue-600">Unfurl</span></span>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-6 text-slate-600">Free tools for the busywork around your work. No sign-up, and your files never leave your device.</p>
            <a className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-blue-700" href="mailto:gridunfurl@gmail.com">
              <Mail size={15} /> gridunfurl@gmail.com
            </a>
          </div>
          {groups.map((group) => (
            <nav aria-label={group.title} key={group.title}>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">{group.title}</h2>
              <ul className="mt-3 space-y-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    {link.external ? (
                      <a className="text-sm text-slate-600 transition hover:text-blue-700" href={link.href} rel="noopener noreferrer" target="_blank">{link.label}</a>
                    ) : (
                      <Link className="text-sm text-slate-600 transition hover:text-blue-700" href={link.href}>{link.label}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>© {new Date().getFullYear()} GridUnfurl</span>
            <Link className="hover:text-slate-900" href="/privacy">Privacy</Link>
            <Link className="hover:text-slate-900" href="/terms">Terms</Link>
            <span className="inline-flex items-center gap-1"><ShieldCheck className="text-emerald-600" size={13} /> Your files stay on your device</span>
          </p>
          <VisitCounter />
        </div>
      </div>
    </footer>
  );
}
