import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Link from "next/link";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Mind Mix - 与名人对话",
  description: "与历史名人对话，或邀请他们一起讨论——圆桌、论坛、辩论",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className={`${geistSans.variable} ${geistMono.variable} h-full`}>
      <body className="min-h-full flex flex-col bg-gray-50 text-gray-900">
        <header className="border-b bg-white px-4 py-3">
          <nav className="mx-auto flex max-w-5xl items-center justify-between gap-4">
            <Link href="/" className="text-lg font-bold tracking-tight">
              Mind Mix
            </Link>
            <div className="flex items-center gap-6 text-sm">
              <Link href="/" className="text-gray-600 hover:text-gray-900">
                角色
              </Link>
              <Link href="/square" className="text-gray-600 hover:text-gray-900">
                广场
              </Link>
              <Link href="/history" className="text-gray-600 hover:text-gray-900">
                历史
              </Link>
            </div>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t bg-white px-4 py-4 text-center text-xs text-gray-400">
          Mind Mix &copy; 2026
        </footer>
      </body>
    </html>
  );
}
