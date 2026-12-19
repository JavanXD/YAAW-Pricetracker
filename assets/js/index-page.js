/**
 * YAAW start page — login redirect and share pop-ups (no inline handlers).
 */
(function () {
    function listProducts(form) {
        var email = form.email.value;
        if (email !== '' && document.getElementById('email').checkValidity()) {
            yaawSession.setEmail(email);
            window.location.href = 'list.html';
            return false;
        }
        return false;
    }

    function openSharePopup(event, anchor) {
        event.preventDefault();
        window.open(
            anchor.href,
            '',
            'menubar=no,toolbar=no,resizable=yes,scrollbars=yes,height=600,width=600'
        );
        return false;
    }

    document.addEventListener('DOMContentLoaded', function () {
        var form = document.querySelector('.yaaw-login-form');
        if (form) {
            form.addEventListener('submit', function (e) {
                e.preventDefault();
                listProducts(form);
            });
        }
        var remembered = yaawSession.getEmail();
        if (remembered) {
            var emailInput = document.getElementById('email');
            if (emailInput) {
                emailInput.value = remembered;
            }
        }
        document.querySelectorAll('[data-yaaw-share-popup]').forEach(function (anchor) {
            anchor.addEventListener('click', function (e) {
                openSharePopup(e, anchor);
            });
        });
    });
})();