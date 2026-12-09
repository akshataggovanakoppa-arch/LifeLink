import { useTranslation } from "react-i18next";
import PageBanner from "../components/PageBanner";

export default function ComingSoon({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  return (
    <main>
      <PageBanner title={t(titleKey)} subtitle={t("soon")} />
    </main>
  );
}
