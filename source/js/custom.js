/**
 * Starry Blog - Custom Image Handling
 *
 * Version: 1.0.0
 * Scope: Main Project
 *
 * 功能：
 * 1. 文章图片加载失败时显示统一占位图片。
 * 2. 支持 PJAX 页面切换。
 * 3. 避免占位图片再次失败时产生无限替换。
 */

(() => {
    'use strict';

    /**
     * 获取网站根路径。
     *
     * 当前项目：
     * /hexo-butterfly-blog/
     */
    const rootPath =
        typeof GLOBAL_CONFIG !== 'undefined' && GLOBAL_CONFIG.root
            ? GLOBAL_CONFIG.root
            : '/';

    const normalizedRoot = rootPath.endsWith('/')
        ? rootPath
        : `${rootPath}/`;

    /**
     * 使用 Butterfly 默认的文章图片错误占位图。
     */
    const fallbackImageUrl = `${normalizedRoot}img/404.jpg`;

    /**
     * 图片加载失败处理。
     *
     * error 事件不会正常冒泡，因此使用 capture。
     * document 级别的监听器不会因为 PJAX 替换页面内容而丢失。
     */
    document.addEventListener(
        'error',
        (event) => {
            const image = event.target;

            if (!(image instanceof HTMLImageElement)) {
                return;
            }

            // 只处理文章正文、首页文章卡片和文章时间轴中的图片。
            // 头像、友链头像等继续由 Butterfly 原生逻辑负责。
            const contentImage = image.closest(
                '#article-container, #recent-posts, #archive, #category, #tag'
            );

            if (!contentImage) {
                return;
            }

            // 防止占位图片再次加载失败后无限替换。
            if (image.dataset.starryFallbackApplied === 'true') {
                return;
            }

            image.dataset.starryFallbackApplied = 'true';

            // 如果图片被链接包裹，同步修正图片链接地址。
            const failedImageUrl = image.currentSrc || image.src;
            const imageLink = image.closest('a');

            if (imageLink && imageLink.href === failedImageUrl) {
                imageLink.href = fallbackImageUrl;
            }

            image.src = fallbackImageUrl;
        },
        true
    );
})();

/**
 * Starry Blog - Global Interactions
 *
 * Version: 1.1.0
 * Scope: Main Project
 *
 * Features:
 * 1. Ctrl/Cmd + K: Open local search.
 * 2. Enter / Space: Activate search trigger.
 * 3. ESC: Exit reading mode or close mobile panels.
 * 4. Alt + ArrowUp: Back to top.
 * 5. Copy selected text: Show Snackbar feedback.
 * 6. External links: Add noopener protection.
 *
 * Compatible with Butterfly 5.7.3 and PJAX.
 */

(() => {
    'use strict';

    // Prevent duplicate initialization.
    const initializedKey = '__starryGlobalInteractionsInitialized';

    if (window[initializedKey]) {
        return;
    }

    window[initializedKey] = true;

    /**
     * Determine whether the current target is an editable element.
     *
     * Keyboard shortcuts should not interfere with text input.
     */
    const isEditableTarget = (target) => {
        if (!(target instanceof Element)) {
            return false;
        }

        return Boolean(
            target.closest(
                [
                    'input',
                    'textarea',
                    'select',
                    '[contenteditable="true"]',
                    '[role="textbox"]'
                ].join(',')
            )
        );
    };

    /**
     * Determine whether a DOM element is currently visible.
     */
    const isVisible = (element) => {
        if (!element) {
            return false;
        }

        const style = window.getComputedStyle(element);

        return (
            style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            element.getClientRects().length > 0
        );
    };

    /**
     * Whether the native Butterfly search dialog is open.
     *
     * We deliberately leave ESC handling to Butterfly when
     * its search dialog is visible.
     */
    const isSearchOpen = () => {
        return isVisible(document.getElementById('search-mask'));
    };

    /**
     * Open the native Butterfly local search.
     *
     * Do not implement another search dialog.
     * Reuse its original click handler and data-loading logic.
     */
    const openSearch = () => {
        const searchTrigger = document.querySelector(
            '#search-button > .search'
        );

        if (!searchTrigger) {
            return;
        }

        if (isSearchOpen()) {
            document.querySelector(
                '#local-search .local-search-input input'
            )?.focus();

            return;
        }

        searchTrigger.click();
    };

    /**
     * Add accessibility attributes to the native search trigger.
     *
     * Butterfly uses a clickable span rather than a native button.
     * We make it keyboard accessible without modifying theme files.
     */
    const enhanceSearchTrigger = () => {
        const searchTrigger = document.querySelector(
            '#search-button > .search'
        );

        if (!searchTrigger) {
            return;
        }

        searchTrigger.setAttribute('role', 'button');
        searchTrigger.setAttribute('tabindex', '0');

        searchTrigger.setAttribute(
            'aria-label',
            '打开站内搜索'
        );

        searchTrigger.setAttribute(
            'aria-keyshortcuts',
            'Control+K Meta+K'
        );

        searchTrigger.setAttribute(
            'title',
            '搜索（Ctrl + K）'
        );
    };

    /**
     * Add keyboard accessibility to search trigger.
     *
     * Use event delegation because the navigation area may
     * be replaced during PJAX navigation.
     */
    document.addEventListener('keydown', (event) => {
        const searchTrigger = event.target instanceof Element
            ? event.target.closest('#search-button > .search')
            : null;

        if (!searchTrigger) {
            return;
        }

        if (
            event.key === 'Enter' ||
            event.key === ' ' ||
            event.key === 'Spacebar'
        ) {
            event.preventDefault();
            searchTrigger.click();
        }
    });

    /**
     * Global keyboard shortcuts.
     */
    document.addEventListener('keydown', (event) => {
        // Ignore IME composition events.
        if (event.isComposing || event.keyCode === 229) {
            return;
        }

        const key = event.key.toLowerCase();
        const editable = isEditableTarget(event.target);

        // -----------------------------------------
        // Ctrl + K / Command + K
        // Open local search
        // -----------------------------------------

        if (
            (event.ctrlKey || event.metaKey) &&
            !event.altKey &&
            key === 'k'
        ) {
            if (editable || event.repeat) {
                return;
            }

            const searchTrigger = document.querySelector(
                '#search-button > .search'
            );

            if (searchTrigger) {
                event.preventDefault();
                openSearch();
            }

            return;
        }

        // -----------------------------------------
        // ESC
        // Close reading mode / mobile panels
        // -----------------------------------------

        if (event.key === 'Escape') {
            // Let Butterfly close its native search dialog.
            if (isSearchOpen()) {
                return;
            }

            // Do not interfere with other editable controls.
            if (editable) {
                return;
            }

            // Exit reading mode first.
            const exitReadMode = document.querySelector(
                'body.read-mode .exit-readmode'
            );

            if (exitReadMode) {
                exitReadMode.click();
                return;
            }

            // Close mobile TOC if open.
            const mobileToc = document.getElementById('card-toc');

            if (mobileToc?.classList.contains('open')) {
                document.getElementById('mobile-toc-button')?.click();
                return;
            }

            // Close mobile sidebar if open.
            const mobileSidebar = document.getElementById(
                'sidebar-menus'
            );

            if (mobileSidebar?.classList.contains('open')) {
                document.getElementById('menu-mask')?.click();
                return;
            }
        }

        // -----------------------------------------
        // Alt + ArrowUp
        // Back to top
        // -----------------------------------------

        if (
            event.altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            event.key === 'ArrowUp'
        ) {
            if (editable) {
                return;
            }

            const backToTop = document.getElementById('go-up');

            if (backToTop && window.scrollY > 0) {
                event.preventDefault();
                backToTop.click();
            }
        }
    });

    /**
     * Copy selected normal text and show Snackbar feedback.
     *
     * Code-block copy buttons already have their own native
     * notification logic, so this only handles text selection.
     */
    document.addEventListener('copy', (event) => {
        const selectedText = window.getSelection()?.toString().trim();

        if (!selectedText) {
            return;
        }

        // Do not show a toast when copying from an input field.
        if (isEditableTarget(event.target)) {
            return;
        }

        if (
            typeof GLOBAL_CONFIG === 'undefined' ||
            !GLOBAL_CONFIG.Snackbar ||
            !window.btf ||
            typeof window.btf.snackbarShow !== 'function'
        ) {
            return;
        }

        window.requestAnimationFrame(() => {
            window.btf.snackbarShow(GLOBAL_CONFIG.copy.success);
        });
    });

    /**
     * Add rel="noopener" to external links opening in new tabs.
     *
     * Do not change target, URL or navigation behavior.
     */
    const secureExternalLinks = (root = document) => {
        root.querySelectorAll('a[target="_blank"][href]').forEach((link) => {
            try {
                const url = new URL(link.href, window.location.href);

                if (url.origin !== window.location.origin) {
                    link.relList.add('noopener');
                }
            } catch (error) {
                // Ignore malformed or unsupported URLs.
            }
        });
    };

    /**
     * Initialize page-level enhancements.
     */
    const initializePageInteractions = () => {
        enhanceSearchTrigger();
        secureExternalLinks(document);
    };

    if (document.readyState === 'loading') {
        document.addEventListener(
            'DOMContentLoaded',
            initializePageInteractions,
            { once: true }
        );
    } else {
        initializePageInteractions();
    }

    /**
     * Register Butterfly native PJAX lifecycle callback.
     *
     * Butterfly 5.7.3 uses btf.addGlobalFn('pjaxComplete')
     * rather than a window 'pjax:complete' event.
     */
    if (
        window.btf &&
        typeof window.btf.addGlobalFn === 'function'
    ) {
        window.btf.addGlobalFn(
            'pjaxComplete',
            initializePageInteractions,
            'starryGlobalInteractions'
        );
    } else {
        console.warn(
            '[StarryBlog] Butterfly PJAX lifecycle API is unavailable.'
        );
    }

})();
