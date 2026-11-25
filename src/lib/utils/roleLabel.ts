/**
 * Returns the display label for a team member's role,
 * appending "-IWF" for vendor (dsta_iwf / dsta_iwf_non_di) staff.
 */
export const getRoleLabel = (
  role: string,
  staffType?: string,
  appointment?: string
): string => {
  if (staffType === 'dsta_iwf' || staffType === 'dsta_iwf_non_di') {
    const ref = (appointment || role || '').toLowerCase();
    if (ref.includes('uxa')) return 'UXA-IWF';
    if (ref.includes('uxd')) return 'UXD-IWF';
    return `${role}-IWF`;
  }
  return role;
};

/**
 * Returns "Name (RoleLabel)" string for a team member.
 */
export const getMemberDisplayName = (
  name: string,
  role: string,
  staffType?: string,
  appointment?: string
): string => {
  return `${name} (${getRoleLabel(role, staffType, appointment)})`;
};
