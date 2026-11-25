
# System Testing Calculations Documentation

This document provides detailed information about how system testing metrics are calculated in the application.

## CSAT Index Calculation

The CSAT (Customer Satisfaction) Index is calculated as follows:

1. For each system test response, we evaluate three components:
   - **Component 1 (Q1)**: SUS score converted to 6-point scale using the formula `(SUS * 5 / 100) + 1`
   - **Component 2 (Q2)**: Look and Feel rating (scale of 1-6)
   - **Component 3 (Q3)**: System Performance rating (scale of 1-6)

2. We count the number of components with high ratings (≥ 5 on the 6-point scale)

3. Calculate CSAT Index: 
   ```
   CSAT Index = (Total number of components rated ≥ 5) / (Total number of components) × 100%
   ```

4. The final result is rounded to one decimal place.

## System Usability Scale (SUS) Calculation

The SUS is calculated as follows:

1. For each system test response, the SUS score is calculated using the standard formula:
   - For odd-numbered questions (1,3,5,7,9): Sum the scores and subtract 5
   - For even-numbered questions (2,4,6,8,10): Subtract each score from 5, then sum
   - SUS = (odd-sum + even-sum) * 2.5

2. For each survey, calculate the average SUS across all responses.

3. The overall SUS is the average of all survey SUS scores.

4. The final result is rounded to one decimal place.

## Overall Statistics

For the overall statistics section:
- **Total Projects**: Count of all projects
- **Total Test Sessions**: Count of all system test surveys
- **Total Test Users**: Count of all system test survey responses
- **CSAT Index**: Calculated as described above
- **Average SUS**: Calculated as described above

All metrics include both survey data and manually entered (custom) metrics.

## Rounding Rules

All values are rounded to one decimal place for display.

