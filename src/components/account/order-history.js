const PAID_STATUSES = new Set(["paid", "packing", "shipped", "completed"]);

export function orderView(order) {
  const pickup = order.fulfilment_method === "pickup";
  const paid = PAID_STATUSES.has(order.status);
  const collected = pickup && paid && !!order.pass_redeemed_at;
  return {
    pickup, paid, collected,
    showShipping: !pickup && paid,
    label: collected ? "Collected" : pickup && order.status === "completed" ? "Completed" : null,
  };
}

// Search only data already shown in the account. Keep server ordering intact.
export function visibleOrders(orders, search, pickupOnly) {
  const query = search.trim().toLowerCase().replace(/^#/, "");
  return orders.filter((order) => {
    if (pickupOnly && order.fulfilment_method !== "pickup") return false;
    if (!query) return true;
    return [
      order.id, order.tracking_number, order.carrier,
      ...(order.line_items || []).map((item) => item.name),
    ].some((value) => String(value || "").toLowerCase().includes(query));
  });
}
