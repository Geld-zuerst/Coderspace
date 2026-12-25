/* ==========================================================================
   pages/query.js — student questions and private status tracking.
   ========================================================================== */
(function () {
  'use strict';
  var CS = window.CS;
  var ui = CS.ui;
  var form = document.getElementById('query-form');
  var message = document.getElementById('query-message');
  var submit = document.getElementById('query-submit');
  var feedback = document.getElementById('query-feedback');
  var filter = document.getElementById('query-filter');
  var list = document.getElementById('query-list');
  var queries = [];

  ui.boot({ active: 'query' }).then(function () {
    return loadQueries();
  }).catch(function (err) {
    list.innerHTML = ui.empty('Could not load your queries', err.message, 'alert');
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = message.value.trim();
    if (text.length < 5 || text.length > 4000) {
      showFeedback('Your query must be between 5 and 4,000 characters.', true);
      return;
    }

    submit.disabled = true;
    submit.classList.add('is-loading');
    showFeedback('', false);
    CS.api.createStudentQuery(text, document.getElementById('query-anonymous').checked)
      .then(function (query) {
        message.value = '';
        document.getElementById('query-anonymous').checked = false;
        showFeedback('Query submitted. Save this tracking ID: ' + query.tracking_id, false);
        return loadQueries().catch(function (err) {
          showFeedback('Query submitted as ' + query.tracking_id +
            ', but the tracker could not refresh: ' + err.message, true);
        });
      }).catch(function (err) {
        showFeedback('Could not submit query: ' + err.message, true);
      }).finally(function () {
        submit.disabled = false;
        submit.classList.remove('is-loading');
      });
  });

  filter.addEventListener('input', renderQueries);

  function showFeedback(text, isError) {
    feedback.textContent = text;
    feedback.hidden = !text;
    feedback.classList.toggle('is-error', !!isError);
  }

  function loadQueries() {
    list.innerHTML = '<div class="skeleton" style="height:140px"></div>';
    return CS.api.listMyQueries().then(function (rows) {
      queries = rows || [];
      renderQueries();
    }).catch(function (err) {
      list.innerHTML = ui.empty('Could not load your queries', err.message, 'alert');
      throw err;
    });
  }

  function renderQueries() {
    var term = filter.value.trim().toLowerCase();
    var rows = queries.filter(function (query) {
      return !term || query.tracking_id.toLowerCase().indexOf(term) !== -1;
    });
    if (!rows.length) {
      list.innerHTML = ui.empty(
        term ? 'No query matches that ID' : 'No queries yet',
        term ? 'Check the tracking ID and try again.' : 'Submitted queries and their latest status will appear here.',
        'mail'
      );
      return;
    }

    list.innerHTML = rows.map(function (query) {
      var status = query.status.replace('_', '-');
      return '<article class="card query-card">' +
        '<div class="query-card-head">' +
          '<span class="query-id">' + ui.esc(query.tracking_id) + '</span>' +
          '<span class="query-status query-status-' + ui.esc(status) + '">' + ui.esc(statusLabel(query.status)) + '</span>' +
        '</div>' +
        '<p class="query-message">' + ui.esc(query.message) + '</p>' +
        '<div class="query-card-foot"><span>' + ui.fmt.relative(query.created_at) + '</span>' +
          (query.is_anonymous ? '<span>Asked anonymously</span>' : '') + '</div>' +
      '</article>';
    }).join('');
  }

  function statusLabel(status) {
    return status === 'in_progress' ? 'In progress' : status.charAt(0).toUpperCase() + status.slice(1);
  }
})();
