// The price of the chosen items in Shield Shop.
export const shopCost = (value, level) =>
  level.items.filter((item) => value.includes(item.id)).reduce((sum, item) => sum + item.cost, 0)
