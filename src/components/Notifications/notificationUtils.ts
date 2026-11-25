// @ts-nocheck

export const getNotificationType = (category: string): { label: string; className: string } => {
  if (category === "project") {
    return { label: "Project", className: "bg-blue-100 text-blue-700" };
  }
  return { label: "General", className: "bg-purple-100 text-purple-700" };
};

/**
 * Determines if a notification should be visible to the current user based on visibility array.
 * visibility is a text[] storing role values: 'all', 'superadmin', 'uxsc', 'user_di', 'user_non_di'
 * 
 * activeRole maps to these values directly.
 */
export const isNotificationVisible = (
  notification: { visibility?: string[] | string; target_user_id?: string | null; category?: string; created_at?: string },
  isUXSC: boolean,
  activeRole?: string,
  currentUserId?: string,
  userCreatedAt?: string
): boolean => {
  // If notification has a target_user_id, only show to that specific user (and superadmins)
  if (notification.target_user_id) {
    if (activeRole === "superadmin") return true;
    // If currentUserId is not available (e.g. legacy auth), fall through to visibility check
    if (!currentUserId) return false;
    return currentUserId === notification.target_user_id;
  }

  // Hide project notifications created before user signed up
  if (
    notification.category === "project" &&
    userCreatedAt &&
    notification.created_at &&
    new Date(notification.created_at) < new Date(userCreatedAt)
  ) {
    // Superadmins can still see all
    if (activeRole !== "superadmin") return false;
  }

  let visibility = notification.visibility;
  if (!visibility) return true;
  
  // Handle legacy single-string values
  if (typeof visibility === "string") visibility = [visibility];
  if (!Array.isArray(visibility) || visibility.length === 0) return true;
  
  // "all" means visible to everyone
  if (visibility.includes("all")) return true;
  
  // Check if the user's active role is in the visibility list
  const role = activeRole || (isUXSC ? "uxsc" : "user");
  
  // superadmin can always see everything
  if (role === "superadmin") return true;
  
  return visibility.includes(role);
};

/**
 * Extracts a CTA action from notification metadata for quick actions.
 */
export const getNotificationCTA = (
  metadata: any
): { label: string; href: string } | null => {
  if (!metadata || typeof metadata !== "object") return null;

  const projectId = metadata.project_id;
  const action = metadata.action;

  if (projectId) {
    switch (action) {
      case "created":
      case "updated":
      case "assigned":
        return { label: "View Project", href: `/project/${projectId}` };
      case "unassigned":
        return null;
      case "survey_started":
        return { label: "View Project", href: `/project/${projectId}` };
      case "test_response":
        return { label: "View Test Session", href: `/project/${projectId}` };
      case "low_sus":
      case "low_projected_sus":
      case "low_csat":
      case "low_csat_index":
        return { label: "View Metrics", href: `/project/${projectId}` };
      default:
        if (projectId) return { label: "View Project", href: `/project/${projectId}` };
    }
  }

  return null;
};
