# Review Trust Sentinel

# MASTER PROMPT: SPAMGUARD AI – AI-BASED SPAM REVIEW DETECTION SYSTEM

Build a complete, professional, responsive and functional web application named **SpamGuard AI**.

**Tagline:** Detect Fake Reviews. Build Digital Trust.

This is a B.Tech CSE academic project. Create a working, demonstrable application with a modern UI, review classification, dashboard, database, history and analytics.

**IMPORTANT DEVELOPMENT INSTRUCTIONS:**
- Generate the complete application in one development pass.
- Prioritise features that Lovable can implement reliably.
- Keep the architecture simple and avoid unnecessary complexity.
- Do not create complicated microservices or excessive files.
- Do not leave buttons, pages or important features unfinished.
- Use practical alternatives when a feature is difficult to implement.
- Never display fake database statistics or claim an unavailable service is connected.

## 1. TECHNOLOGY

Use:
- React and TypeScript.
- Tailwind CSS.
- Lucide icons.
- Recharts for charts.
- Supabase for database and backend operations.
- Supabase Edge Functions for server-side API operations.

Keep the application compatible with Lovable's supported development and deployment environment.

## 2. UI DESIGN

Create a premium AI SaaS dashboard.

Design requirements:
- Dark navy background with blue and violet accents.
- Modern cards, clean typography and subtle gradients.
- Professional sidebar and top navigation.
- Rounded corners and subtle animations.
- Responsive desktop, tablet and mobile layouts.
- Optional light mode.
- Loading indicators, success notifications and error messages.

The interface must be attractive, simple and easy to navigate.

## 3. MAIN NAVIGATION

Create these fully working pages:

1. Dashboard
2. Review Analysis
3. Model Performance
4. Review History
5. Analytics
6. Settings

Use a consistent layout across all pages.

## 4. DASHBOARD

Display:
- Total Reviews Analysed.
- Spam Reviews Detected.
- Genuine Reviews Detected.
- Spam Detection Rate.

Include:
- Spam vs Genuine pie chart.
- Review analysis trend chart.
- Model comparison chart.
- Recent predictions table.

Use actual stored data. Display zero or an informative empty state when no records exist.

## 5. REVIEW ANALYSIS

Create a review analysis interface with:
- Large text input.
- Character counter.
- Clear button.
- Analyse Review button.
- Genuine example button.
- Spam example button.

Example genuine review:
"The product quality is excellent. Delivery was fast and the packaging was good."

Example spam review:
"AMAZING OFFER!!! BUY NOW!!! CLICK THIS LINK TO GET FREE PRODUCTS!!!"

**Prediction workflow:**
1. Validate review text.
2. Send it to the server-side prediction function.
3. Process the review using NLP and text features.
4. Generate the spam/genuine prediction.
5. Save the prediction in Supabase.
6. Display the result.

Display:
- Spam or Genuine classification.
- Selected model.
- Model score when available.
- Submitted review.
- Prediction timestamp.
- Processing time.
- Short explanation.

Include Copy Result, Analyse Another and View History buttons.

Do not present predictions as guaranteed truth.

## 6. MACHINE LEARNING

Implement and compare these four algorithms as the project's ML methodology:

1. Multinomial Naive Bayes.
2. Logistic Regression.
3. Linear SVM.
4. Random Forest.

**Implementation priority:**
- Use a hosted Python Scikit-learn prediction API if it can be integrated reliably.
- Otherwise, use a lightweight server-side text-classification implementation with clearly identified limitations.
- Do not claim that Scikit-learn models are running unless they actually are.
- Keep prediction logic on the server side rather than using hardcoded frontend predictions.

Use:
- Text preprocessing.
- Lowercase conversion.
- Whitespace normalisation.
- URL and HTML handling.
- TF-IDF or an appropriate lightweight text-feature method.
- Spam/genuine classification.

Provide a small demonstration dataset with clearly labelled sample data.

If CSV upload is supported, accept:
- `review_text`
- `label` (spam/genuine)

Do not require complicated dataset management or advanced training infrastructure.

## 7. MODEL PERFORMANCE

Create four model cards:
- Naive Bayes.
- Logistic Regression.
- Linear SVM.
- Random Forest.

Display:
- Model name.
- Implementation status.
- Accuracy.
- Precision.
- Recall.
- F1-score.

Include:
- Model comparison chart.
- Active model selection.
- Train/Compare button where supported.

Use actual evaluation results when available. If models are illustrative or unavailable, label them clearly. Never invent performance metrics.

## 8. REVIEW HISTORY

Store predictions in Supabase.

Display:
- Review ID.
- Review text.
- Predicted category.
- Model used.
- Score.
- Date and time.

Implement:
- Search.
- Spam/Genuine filters.
- Sorting.
- Review details.
- Delete with confirmation.
- CSV export.
- Pagination.

All features must work with stored records.

## 9. ANALYTICS

Include:
- Total reviews analysed.
- Spam and genuine distribution.
- Review trends.
- Daily, weekly and monthly filters.
- Model comparison chart.

Use actual stored data.

## 10. SETTINGS

Include:
- Application information.
- Database connection status.
- Prediction service status.
- Active model.
- Theme selection.
- Test Connection button.

Display accurate connection information.

## 11. DATABASE

Use Supabase with a simple database structure.

Create:

**reviews**
- id
- review_text
- predicted_label
- model_name
- model_score
- created_at

**model_information**
- id
- model_name
- accuracy
- precision
- recall
- f1_score
- status

Use secure database access and appropriate Row Level Security policies.

## 12. FUNCTIONALITY AND RELIABILITY

Ensure:
- All navigation links work.
- All buttons perform their intended actions.
- Review analysis works.
- Results are saved correctly.
- Dashboard statistics update automatically.
- History search and filters work.
- CSV export works.
- Charts use actual data.
- Invalid and empty reviews are rejected.
- Errors are displayed clearly.
- The application works on mobile and desktop.
- No unnecessary placeholder features remain.

Use Supabase Edge Functions for secure server-side operations where appropriate.

If an external ML service is required but not configured, clearly display its connection status and provide a simple configuration method. Never show fake successful predictions.

## 13. FINAL DEVELOPMENT PRIORITY

Build everything in this order within the same project:

1. Complete responsive UI and all six pages.
2. Database and Supabase integration.
3. Review analysis and prediction workflow.
4. Four-model comparison interface.
5. Review history and CSV export.
6. Dashboard and analytics.
7. Settings and connection status.
8. Final functionality and responsive checks.

Avoid unnecessary advanced features, complicated architecture, excessive animations and features that increase generation difficulty.

## FINAL GOAL

Deliver **SpamGuard AI – AI-Based Spam Review Detection System** as a professional, attractive, easy-to-use and functional academic project.

The final result must be a complete website with working navigation, review analysis, database storage, dashboard, model comparison, history and analytics.

**Prioritise successful one-pass generation, reliable functionality, simple implementation and professional design. Do not sacrifice essential features for unnecessary complexity.**

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://review-trust-sentinel.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d6ceec66-5b4a-4a5c-8a15-6ac8eb0e73b2).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
