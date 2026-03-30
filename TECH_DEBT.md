# Technical Debt Log

## High Priority
- [ ] **Gemini API:** Replace `any` types in `services/aiService.ts` with proper interfaces.
- [ ] **UI Components:** Implement `useCallback` in large components like `POS` and `Dashboard` to prevent unnecessary re-renders.
- [ ] **Data Access:** Convert `localForage` usage to a generalized service layer to decouple from the specific storage implementation.

## Medium Priority
- [ ] **Error Handling:** Unify error handling across all services to use `uiStore.showError`.
- [ ] **Code Structure:** Refactor large components in `app/` into smaller, reusable components in `components/`.

## Low Priority
- [ ] **Performance:** Implement virtual scrolling for large lists in `inventory` and `audit` pages.
