import { PageFx } from "@/components/animations/page-fx";
import { ScrollPolish } from "@/components/animations/scroll-polish";

/** The sign-in screens get the same entrance effects as the rest of the site. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main>{children}</main>
      <ScrollPolish />
      <PageFx />
    </>
  );
}
