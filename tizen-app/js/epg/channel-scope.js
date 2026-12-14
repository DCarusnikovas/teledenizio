(function (root) {
  'use strict';

  function visible(channels, isChannelHidden, isGroupHidden) {
    return (channels || []).filter(function (channel) {
      return !(isChannelHidden && isChannelHidden(channel)) && !(isGroupHidden && isGroupHidden(channel.group));
    });
  }

  root.TeledenizioEPGChannelScope = { visible:visible };
})(window);
