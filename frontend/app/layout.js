export const metadata = {
  title: "Before It Breaks",
  description: "See what a code change can break before you make it",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
