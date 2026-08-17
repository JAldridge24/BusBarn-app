// Shared helpers for working with User entities as crew

export function getUserDisplayName(user) {
  return user?.display_name || user?.full_name || user?.email || "";
}

export function getUserInitials(user) {
  const name = getUserDisplayName(user);
  if (!name) return "?";
  return name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
}