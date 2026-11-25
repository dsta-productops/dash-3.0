// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";
import { CustomMetric } from "@/lib/types";

const getTableNameByMetricType = (metricType: string): string => {
  switch (metricType) {
    case 'usability':
      return 'custom_metrics_usability';
    case 'desirability':
      return 'custom_metrics_desirability';
    case 'utility':
    case 'ops_impact':
      return 'custom_metrics_ops_impact';
    case 'others':
      return 'custom_metrics_others';
    default:
      console.error(`Invalid metric type: ${metricType}`);
      return 'custom_metrics_ops_impact'; // default fallback
  }
};

/**
 * Add a custom metric to the database in the appropriate table based on metric type
 * @param projectId - ID of the project
 * @param category - Category of the metric
 * @param value - Value of the metric
 * @param testingType - Type of testing ('all', 'prototype', 'system')
 * @param metricType - Type of metric ('usability', 'desirability', 'ops_impact')
 * @param validated - Whether the metric is validated (ops_impact only)
 * @param lastValidatedDate - Last validated date (ops_impact only)
 * @returns Promise<CustomMetric | null> - The created custom metric, or null on error
 */
export const addCustomMetric = async (
  projectId: string,
  category: string,
  value: string,
  testingType: 'prototype' | 'system' | 'all',
  metricType: 'usability' | 'desirability' | 'ops_impact' | 'others',
  validated?: boolean,
  lastValidatedDate?: Date
): Promise<CustomMetric | null> => {
  try {
    console.log("Adding custom metric:", {projectId, category, value, testingType, metricType, validated, lastValidatedDate});
    
    const tableName = getTableNameByMetricType(metricType);
    console.log(`Using table: ${tableName}`);
    
    
    // Clean the value by removing '/6' suffix if present
    const cleanValue = value.replace(/\/6$/, '');
    
    const insertData: any = {
      project_id: projectId,
      category,
      value: cleanValue,
      testing_type: testingType
    };

    // Add ops_impact-specific fields
    if (metricType === 'ops_impact' || metricType === 'utility') {
      insertData.validated = validated || false;
      if (lastValidatedDate) {
        insertData.last_validated_date = lastValidatedDate.toISOString();
      }
    }
    
    const { data, error } = await supabase
      .from(tableName)
      .insert([insertData])
      .select();
      
    if (error) {
      console.error(`Error adding custom metric to ${tableName}:`, error);
      throw error;
    }
    
    console.log(`Custom metric added successfully to ${tableName}:`, data);
    
    // Make sure we handle the data correctly with proper typing
    if (data && data.length > 0) {
      const metric: CustomMetric = {
        id: data[0].id,
        category: data[0].category,
        value: data[0].value,
        project_id: data[0].project_id,
        created_at: data[0].created_at,
        testing_type: data[0].testing_type as 'prototype' | 'system' | 'all',
        metric_type: metricType,
        validated: data[0].validated,
        last_validated_date: data[0].last_validated_date
      };
      
      return metric;
    }
    return null;
  } catch (error) {
    console.error("Exception in addCustomMetric:", error);
    return null;
  }
};

/**
 * Update an existing custom metric
 * @param metricId - ID of the metric to update
 * @param category - New category
 * @param value - New value
 * @param testingType - Type of testing ('all', 'prototype', 'system')
 * @param metricType - Type of metric ('usability', 'desirability', 'ops_impact')
 * @param validated - Whether the metric is validated (ops_impact only)
 * @param lastValidatedDate - Last validated date (ops_impact only)
 * @returns Promise<boolean> - Whether the operation was successful
 */
export const updateCustomMetric = async (
  metricId: string,
  category: string,
  value: string,
  testingType: 'prototype' | 'system' | 'all',
  metricType: 'usability' | 'desirability' | 'ops_impact' | 'others',
  validated?: boolean,
  lastValidatedDate?: Date
): Promise<boolean> => {
  try {
    console.log("Updating custom metric:", {metricId, category, value, testingType, metricType, validated, lastValidatedDate});
    
    
    const tableName = getTableNameByMetricType(metricType);
    
    // Clean the value by removing '/6' suffix if present
    const cleanValue = value.replace(/\/6$/, '');
    
    const updateData: any = {
      category,
      value: cleanValue,
      testing_type: testingType
    };

    // Add ops_impact-specific fields
    if (metricType === 'ops_impact' || metricType === 'utility') {
      updateData.validated = validated || false;
      if (lastValidatedDate) {
        updateData.last_validated_date = lastValidatedDate.toISOString();
      } else {
        updateData.last_validated_date = null;
      }
    }
    
    const { error } = await supabase
      .from(tableName)
      .update(updateData)
      .eq('id', metricId);
      
    if (error) {
      console.error(`Error updating custom metric in ${tableName}:`, error);
      throw error;
    }
    
    console.log(`Custom metric updated successfully in ${tableName}`);
    return true;
  } catch (error) {
    console.error("Exception in updateCustomMetric:", error);
    return false;
  }
};

/**
 * Delete a custom metric
 * @param metricId - ID of the metric to delete
 * @param metricType - Type of metric ('usability', 'desirability', 'ops_impact')
 * @returns Promise<boolean> - Whether the operation was successful
 */
export const deleteCustomMetric = async (
  metricId: string,
  metricType: 'usability' | 'desirability' | 'ops_impact' | 'others'
): Promise<boolean> => {
  try {
    console.log("Deleting custom metric:", {metricId, metricType});
    
    const tableName = getTableNameByMetricType(metricType);
    
    const { error } = await supabase
      .from(tableName)
      .delete()
      .eq('id', metricId);
      
    if (error) {
      console.error(`Error deleting custom metric from ${tableName}:`, error);
      throw error;
    }
    
    console.log(`Custom metric deleted successfully from ${tableName}`);
    return true;
  } catch (error) {
    console.error("Exception in deleteCustomMetric:", error);
    return false;
  }
};

/**
 * Fetch custom metrics for a project
 * @param projectId - ID of the project
 * @param metricType - Type of metric ('usability', 'desirability', 'ops_impact')
 * @returns Promise<CustomMetric[]> - The project's custom metrics
 */
export const fetchCustomMetrics = async (
  projectId: string,
  metricType: 'usability' | 'desirability' | 'ops_impact' | 'others'
): Promise<CustomMetric[]> => {
  try {
    console.log(`Fetching ${metricType} custom metrics for project:`, projectId);
    
    const tableName = getTableNameByMetricType(metricType);
    
    const { data, error } = await supabase
      .from(tableName)
      .select('*')
      .eq('project_id', projectId);
      
    if (error) {
      console.error(`Error fetching custom metrics from ${tableName}:`, error);
      throw error;
    }
    
    console.log(`Custom metrics fetched successfully from ${tableName}:`, data);
    
    // Make sure we properly map the data and handle the testing_type field
    return (data || []).map(metric => ({
      id: metric.id,
      category: metric.category,
      value: metric.value,
      project_id: metric.project_id,
      created_at: metric.created_at,
      testing_type: metric.testing_type as 'prototype' | 'system' | 'all',
      metric_type: metricType,
      validated: metric.validated,
      last_validated_date: metric.last_validated_date
    }));
  } catch (error) {
    console.error(`Exception in fetchCustomMetrics for ${metricType}:`, error);
    return [];
  }
};
