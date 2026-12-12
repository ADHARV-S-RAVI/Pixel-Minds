# Graph Report - Pixel-Minds  (2026-12-12)

## Corpus Check
- 103 files · ~280,848 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 556 nodes · 769 edges · 32 communities detected
- Extraction: 83% EXTRACTED · 17% INFERRED · 0% AMBIGUOUS · INFERRED: 128 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]
- [[_COMMUNITY_Community 1|Community 1]]
- [[_COMMUNITY_Community 2|Community 2]]
- [[_COMMUNITY_Community 3|Community 3]]
- [[_COMMUNITY_Community 4|Community 4]]
- [[_COMMUNITY_Community 5|Community 5]]
- [[_COMMUNITY_Community 6|Community 6]]
- [[_COMMUNITY_Community 7|Community 7]]
- [[_COMMUNITY_Community 9|Community 9]]
- [[_COMMUNITY_Community 10|Community 10]]
- [[_COMMUNITY_Community 11|Community 11]]
- [[_COMMUNITY_Community 12|Community 12]]
- [[_COMMUNITY_Community 13|Community 13]]
- [[_COMMUNITY_Community 14|Community 14]]
- [[_COMMUNITY_Community 15|Community 15]]
- [[_COMMUNITY_Community 17|Community 17]]
- [[_COMMUNITY_Community 18|Community 18]]
- [[_COMMUNITY_Community 20|Community 20]]
- [[_COMMUNITY_Community 22|Community 22]]
- [[_COMMUNITY_Community 23|Community 23]]
- [[_COMMUNITY_Community 24|Community 24]]
- [[_COMMUNITY_Community 25|Community 25]]
- [[_COMMUNITY_Community 26|Community 26]]
- [[_COMMUNITY_Community 28|Community 28]]
- [[_COMMUNITY_Community 29|Community 29]]
- [[_COMMUNITY_Community 30|Community 30]]
- [[_COMMUNITY_Community 31|Community 31]]
- [[_COMMUNITY_Community 33|Community 33]]
- [[_COMMUNITY_Community 34|Community 34]]
- [[_COMMUNITY_Community 35|Community 35]]
- [[_COMMUNITY_Community 41|Community 41]]
- [[_COMMUNITY_Community 42|Community 42]]

## God Nodes (most connected - your core abstractions)
1. `say()` - 20 edges
2. `recordAuditLog()` - 10 edges
3. `uploadImage()` - 10 edges
4. `createCommunityPost()` - 9 edges
5. `updateCommunityPost()` - 9 edges
6. `logSecurityEvent()` - 9 edges
7. `render()` - 8 edges
8. `go()` - 8 edges
9. `triggerNavigation()` - 8 edges
10. `handleSaveAllSettings()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `say()` --calls--> `if()`  [INFERRED]
  src\store.tsx → src\ui.tsx
- `uploadAnnouncementImage()` --calls--> `uploadImage()`  [INFERRED]
  src\services\announcements.ts → src\services\storage.ts
- `setResolvingReportId()` --calls--> `say()`  [INFERRED]
  src\pages.tsx → src\store.tsx
- `fetchReferrals()` --calls--> `getUserReferrals()`  [INFERRED]
  src\pixels.tsx → src\services\referrals.ts
- `say()` --calls--> `handleSendComment()`  [INFERRED]
  src\store.tsx → src\ui.tsx

## Communities

### Community 0 - "Community 0"
Cohesion: 0.07
Nodes (41): addPostComment(), createAdminCommunityPost(), createCommunityPost(), deleteCommunityPost(), deletePostComment(), formatTimeAgo(), getPostLikes(), handleContentMentions() (+33 more)

### Community 1 - "Community 1"
Cohesion: 0.08
Nodes (33): handleApply(), handleSkip(), markOnboarded(), handleSubmit(), handleSaveAllSettings(), handleSubmit(), handleVerifyOtp(), handleVerifyReferral() (+25 more)

### Community 2 - "Community 2"
Cohesion: 0.08
Nodes (18): createAdminCommunityPost(), deleteCommunityPost(), recordAuditLog(), updateCommunityPost(), createAnnouncement(), deleteAnnouncement(), formatAnnouncementRow(), updateAnnouncement() (+10 more)

### Community 3 - "Community 3"
Cohesion: 0.1
Nodes (23): formatDate(), addAdminDeletedOppId(), deleteOpportunityAdmin(), getAdminDeletedOppIds(), getAdminModifiedOpps(), getAllOpportunities(), getOpportunityById(), getPublishedOpportunities() (+15 more)

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (19): handleSubmit(), executeDeleteAccount(), handleDeactivateAccount(), handleUnlinkGoogle(), handleVerifyAndSavePassword(), loadIdentities(), getUserBookmarks(), toggleBookmarkRecord() (+11 more)

### Community 5 - "Community 5"
Cohesion: 0.09
Nodes (20): fetchNotifications(), handleMarkAll(), handleMarkOne(), handleNewNotificationEvent(), handleNotificationClick(), handleNotificationUpdateEvent(), handleToggle(), handleVisibilityChange() (+12 more)

### Community 6 - "Community 6"
Cohesion: 0.15
Nodes (20): bezier(), build(), clamp01(), compile(), emit(), frame(), go(), measure() (+12 more)

### Community 7 - "Community 7"
Cohesion: 0.12
Nodes (12): buildPipeline(), compile(), handleExploreClick(), handleExploreKeyDown(), handleExplorePointerUp(), handleProfileClick(), handleProfileKeyDown(), handleProfilePointerUp() (+4 more)

### Community 9 - "Community 9"
Cohesion: 0.29
Nodes (11): handleConfirmRegistration(), loadApplications(), loadSubmissions(), confirmOpportunityRegistration(), getLocalStorageApplications(), getUserApplications(), parseEpochMs(), recordOpportunityApplication() (+3 more)

### Community 10 - "Community 10"
Cohesion: 0.19
Nodes (6): dismissGestureGuide(), handleStep1ButtonClick(), handleStep1PointerUp(), handleStep2Tap(), loadData(), openDetailIfAuthed()

### Community 11 - "Community 11"
Cohesion: 0.24
Nodes (10): applySeoMetadata(), upsertCanonicalLink(), upsertJsonLd(), upsertMetaTag(), buildBaseJsonLd(), buildBreadcrumbJsonLd(), buildOpportunitySeo(), normalizePathname() (+2 more)

### Community 12 - "Community 12"
Cohesion: 0.29
Nodes (10): getPrimaryImageUrl(), parseOpportunityImages(), sanitizeFileName(), uploadAvatar(), uploadImage(), uploadOpportunityImage(), uploadPostImage(), uploadProfileBanner() (+2 more)

### Community 13 - "Community 13"
Cohesion: 0.42
Nodes (7): buildRegistrationHtml(), buildSubmissionHtml(), checkRateLimit(), escapeHtml(), handler(), isAllowedOrigin(), isValidSafeUrl()

### Community 14 - "Community 14"
Cohesion: 0.29
Nodes (3): AdminRoute(), ProtectedRoute(), useAuth()

### Community 15 - "Community 15"
Cohesion: 0.67
Nodes (6): dispatchEmail(), getSentEmailKeys(), isEmailAlreadySent(), recordEmailSent(), sendRegistrationConfirmationEmail(), sendSubmissionConfirmationEmail()

### Community 17 - "Community 17"
Cohesion: 0.48
Nodes (5): clean(), opportunityText(), scoreOpportunity(), timestamp(), words()

### Community 18 - "Community 18"
Cohesion: 0.47
Nodes (5): checkAnnouncement(), handleDismiss(), handleKeyDown(), handleNavigateDestination(), getActiveAnnouncements()

### Community 20 - "Community 20"
Cohesion: 0.33
Nodes (1): ErrorBoundary

### Community 22 - "Community 22"
Cohesion: 0.7
Nodes (4): escapeAttr(), escapeText(), injectSeoIntoHtml(), serializeJsonLd()

### Community 23 - "Community 23"
Cohesion: 0.5
Nodes (3): Count(), fetchReferrals(), useCount()

### Community 24 - "Community 24"
Cohesion: 0.5
Nodes (1): LauncherActivity

### Community 25 - "Community 25"
Cohesion: 0.83
Nodes (3): cleanupUserStorageFolder(), handler(), isAllowedOrigin()

### Community 26 - "Community 26"
Cohesion: 0.67
Nodes (2): isActive(), navLinkClass()

### Community 28 - "Community 28"
Cohesion: 0.67
Nodes (2): getBranchesForCourse(), isPredefinedBranch()

### Community 29 - "Community 29"
Cohesion: 0.67
Nodes (2): handlePixelClick(), spawnExplosion()

### Community 30 - "Community 30"
Cohesion: 0.83
Nodes (3): formatRelativeTime(), getRecentPlatformActivities(), sanitizeDisplayName()

### Community 31 - "Community 31"
Cohesion: 0.83
Nodes (3): getPageCount(), normalizePage(), paginateItems()

### Community 33 - "Community 33"
Cohesion: 0.67
Nodes (1): Application

### Community 34 - "Community 34"
Cohesion: 0.67
Nodes (1): DelegationService

### Community 35 - "Community 35"
Cohesion: 1.0
Nodes (2): rankOf(), tierInfo()

### Community 41 - "Community 41"
Cohesion: 1.0
Nodes (2): getAuthRedirectUrl(), getCanonicalOrigin()

### Community 42 - "Community 42"
Cohesion: 1.0
Nodes (2): getCategoryMeta(), grad()

## Knowledge Gaps
- **Thin community `Community 20`** (6 nodes): `ErrorBoundary`, `.componentDidCatch()`, `.componentDidUpdate()`, `.getDerivedStateFromError()`, `.render()`, `ErrorBoundary.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 24`** (4 nodes): `LauncherActivity.java`, `LauncherActivity`, `.getLaunchingUrl()`, `.onCreate()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 26`** (4 nodes): `handleLogout()`, `isActive()`, `navLinkClass()`, `Navbar.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 28`** (4 nodes): `getBranchesForCourse()`, `isPredefinedBranch()`, `isPredefinedCourse()`, `academicOptions.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 29`** (4 nodes): `handleGoBack()`, `handlePixelClick()`, `spawnExplosion()`, `NotFound.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 33`** (3 nodes): `Application.java`, `Application`, `.onCreate()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 34`** (3 nodes): `DelegationService.java`, `DelegationService`, `.onCreate()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 35`** (3 nodes): `rankOf()`, `tierInfo()`, `data.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 41`** (3 nodes): `authRedirect.ts`, `getAuthRedirectUrl()`, `getCanonicalOrigin()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 42`** (3 nodes): `meta.ts`, `getCategoryMeta()`, `grad()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `say()` connect `Community 4` to `Community 0`, `Community 9`, `Community 2`, `Community 1`?**
  _High betweenness centrality (0.112) - this node is a cross-community bridge._
- **Why does `deleteReportedItem()` connect `Community 2` to `Community 0`, `Community 3`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **Why does `handleSaveAllSettings()` connect `Community 1` to `Community 0`, `Community 4`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Are the 16 inferred relationships involving `say()` (e.g. with `setResolvingReportId()` and `if()`) actually correct?**
  _`say()` has 16 INFERRED edges - model-reasoned connections that need verification._
- **Are the 6 inferred relationships involving `recordAuditLog()` (e.g. with `createAnnouncement()` and `updateAnnouncement()`) actually correct?**
  _`recordAuditLog()` has 6 INFERRED edges - model-reasoned connections that need verification._
- **Are the 2 inferred relationships involving `uploadImage()` (e.g. with `uploadAnnouncementImage()` and `logFailedUpload()`) actually correct?**
  _`uploadImage()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Are the 5 inferred relationships involving `createCommunityPost()` (e.g. with `handleRepost()` and `safeUrl()`) actually correct?**
  _`createCommunityPost()` has 5 INFERRED edges - model-reasoned connections that need verification._