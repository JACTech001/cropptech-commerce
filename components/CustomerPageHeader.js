import CustomerNotificationBell from "./CustomerNotificationBell";
import StoreNavigation from "./StoreNavigation";

export default function CustomerPageHeader({ backHref = "/shop", backLabel = "CONTINUE SHOPPING" }) {
  return (
    <>
      <StoreNavigation fallbackHref={backHref} fallbackLabel={backLabel} showCurrency={false} showAccount={false}/>
      <div className="unified-notification-position"><CustomerNotificationBell/></div>
    </>
  );
}
