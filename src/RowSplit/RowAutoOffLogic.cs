using System.Collections.Generic;
using SlShared.Json;

namespace ProjectCook
{
    // Auto off: after a click on Load, one cooking station uses the game's own split until an item of that moment leaves
    // it. It holds one cooking station, in memory only, and the config entry RowSplit does not change. This file must not
    // use any game or BepInEx type, because the unit tests compile it alone.
    public sealed class RowAutoOff
    {
        private bool active;
        private long ownerId;
        private readonly HashSet<long> itemIds = new HashSet<long>();
        // The frame in which an item left, or -1. Until its end auto off can come back (Resume).
        private int leftFrame = -1;

        // The clicked recipe needs all items of the cooking station: the game's match of all items gives more dishes of it
        // than the rows. A recipe of another tier of the same dish counts as the clicked one.
        public static bool Starts(RowSplitLogic.RecipeKey clicked, IReadOnlyList<RowSplitLogic.RecipeKey> whole, IReadOnlyList<RowSplitLogic.RecipeKey> plan)
            => Count(whole, clicked) > Count(plan, clicked);

        // The rows give the clicked recipe as often as the game's match of all items, so row split stays on after this click.
        public static bool Ends(RowSplitLogic.RecipeKey clicked, IReadOnlyList<RowSplitLogic.RecipeKey> whole, IReadOnlyList<RowSplitLogic.RecipeKey> plan)
        {
            int rows = Count(plan, clicked);
            return rows > 0 && rows >= Count(whole, clicked);
        }

        // The dishes of the clicked recipe in a list with one key for each dish.
        public static int Count(IReadOnlyList<RowSplitLogic.RecipeKey> keys, RowSplitLogic.RecipeKey clicked)
        {
            int count = 0;
            foreach (var key in keys)
                if (RowSplitLogic.IsSameDish(clicked, key)) count++;
            return count;
        }

        // The recipe id of the JSON of a click on Load (Ac_Cooking_RecipeClick.JsonData), or 0.
        public static int ClickedRecipe(string json)
        {
            var objects = FlatJson.ReadArray("[" + json + "]");
            if (objects == null || objects.Count != 1) return 0;
            return objects[0].Fields.TryGetValue("recipeId", out object id) && id is double number ? (int)number : 0;
        }

        public void Begin(long owner, IEnumerable<long> items)
        {
            active = true;
            leftFrame = -1;
            ownerId = owner;
            itemIds.Clear();
            itemIds.UnionWith(items);
        }

        public bool IsActive(long owner) => active && ownerId == owner;

        // True when this call ended auto off: an item of its start is not on the cooking station now. A refresh of
        // another owner leaves it alone.
        public bool Keep(long owner, IEnumerable<long> items, int frame)
        {
            if (!IsActive(owner)) return false;
            var now = new HashSet<long>(items);
            if (now.IsSupersetOf(itemIds)) return false;
            active = false;
            leftFrame = frame;
            return true;
        }

        // Whether an item left in this frame, so that a refresh reads the items for Resume only then.
        public bool LeftIn(int frame) => leftFrame == frame;

        // True when this call started auto off again: the items of its start are all back in the frame in which one left.
        // The game moves an item inside the cooking station in two steps, off and on again, and a refresh can run
        // between them.
        public bool Resume(long owner, IEnumerable<long> items, int frame)
        {
            if (active || leftFrame < 0 || leftFrame != frame || ownerId != owner) return false;
            if (!new HashSet<long>(items).IsSupersetOf(itemIds)) return false;
            active = true;
            leftFrame = -1;
            return true;
        }

        public void Clear()
        {
            active = false;
            leftFrame = -1;
            itemIds.Clear();
        }

        // A click on the toggle at that owner: true when it ended auto off.
        public bool Click(long owner)
        {
            if (!IsActive(owner)) return false;
            Clear();
            return true;
        }
    }
}
