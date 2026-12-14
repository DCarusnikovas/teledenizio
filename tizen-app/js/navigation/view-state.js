(function (root) {
  'use strict';

  function capture(state) {
    return { group:state.group, index:state.index, screen:state.screen };
  }
  function restore(state, snapshot, isGroupAvailable) {
    if (!snapshot) return false;
    var group = snapshot.group || 'all';
    if (typeof isGroupAvailable === 'function' && !isGroupAvailable(group)) group = 'all';
    state.group = group;
    state.index = Math.max(0, Number(snapshot.index) || 0);
    state.screen = snapshot.screen === 'groups' ? 'groups' : 'channels';
    return true;
  }
  function enterChannels(state, workspace) {
    state.screen = 'channels';
    if (workspace) workspace.classList.add('channel-mode');
  }
  function enterGroups(state, workspace) {
    state.screen = 'groups';
    if (workspace) workspace.classList.remove('channel-mode');
  }
  root.TeledenizioViewState = { capture:capture, restore:restore, enterChannels:enterChannels, enterGroups:enterGroups };
})(window);
