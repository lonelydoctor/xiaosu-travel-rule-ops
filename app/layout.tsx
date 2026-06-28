import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "智行天下商旅智能体",
  description: "把外部商旅规则变化转成企业审批、报销、客服、知识库和测试清单"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
