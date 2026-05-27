"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActionKey = exports.RelationKey = exports.EntityTypeKey = void 0;
var EntityTypeKey;
(function (EntityTypeKey) {
    EntityTypeKey["USER"] = "user";
    EntityTypeKey["FOLDER"] = "folder";
    EntityTypeKey["DOCUMENT"] = "document";
})(EntityTypeKey || (exports.EntityTypeKey = EntityTypeKey = {}));
var RelationKey;
(function (RelationKey) {
    RelationKey["PARENT"] = "parent";
    RelationKey["WRITE_PARENT"] = "write_parent";
    RelationKey["READER"] = "reader";
    RelationKey["WRITER"] = "writer";
})(RelationKey || (exports.RelationKey = RelationKey = {}));
var ActionKey;
(function (ActionKey) {
    ActionKey["READ_FOLDER"] = "read_folder";
    ActionKey["WRITE_FOLDER"] = "write_folder";
    ActionKey["READ_DOCUMENT"] = "read_doc";
    ActionKey["WRITE_DOCUMENT"] = "write_doc";
})(ActionKey || (exports.ActionKey = ActionKey = {}));
